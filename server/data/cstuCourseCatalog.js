const cstuCourseCatalog = [
  // =========================
  // 1ST YEAR - 1ST SEMESTER
  // =========================
  { courseCode: "ICT 1101", courseName: "Structured Programming Language", department: "ICT", year: 1, semester: 1, credit: 3, contactHours: 3, courseType: "Theory" },
  { courseCode: "ICT 1102", courseName: "Structured Programming Language Sessional", department: "ICT", year: 1, semester: 1, credit: 1.5, contactHours: 3, courseType: "Sessional" },
  { courseCode: "EEE 1101", courseName: "Introduction to Electrical Engineering", department: "EEE", year: 1, semester: 1, credit: 3, contactHours: 3, courseType: "Theory" },
  { courseCode: "EEE 1102", courseName: "Introduction to Electrical Engineering Sessional", department: "EEE", year: 1, semester: 1, credit: 0.75, contactHours: 1.5, courseType: "Sessional" },
  { courseCode: "PHY 1121", courseName: "Physics", department: "PHY", year: 1, semester: 1, credit: 3, contactHours: 3, courseType: "Theory" },
  { courseCode: "PHY 1122", courseName: "Physics Sessional", department: "PHY", year: 1, semester: 1, credit: 0.75, contactHours: 1.5, courseType: "Sessional" },
  { courseCode: "MATH 1121", courseName: "Differential and Integral Calculus", department: "MATH", year: 1, semester: 1, credit: 3, contactHours: 3, courseType: "Theory" },
  { courseCode: "STAT 1121", courseName: "Statistics", department: "STAT", year: 1, semester: 1, credit: 3, contactHours: 3, courseType: "Theory" },
  { courseCode: "HSS 1121", courseName: "English", department: "HSS", year: 1, semester: 1, credit: 3, contactHours: 3, courseType: "Theory" },

  // =========================
  // 1ST YEAR - 2ND SEMESTER
  // =========================
  { courseCode: "ICT 1201", courseName: "Data Structure", department: "ICT", year: 1, semester: 2, credit: 3, contactHours: 3, courseType: "Theory" },
  { courseCode: "ICT 1202", courseName: "Data Structure Sessional", department: "ICT", year: 1, semester: 2, credit: 1.5, contactHours: 3, courseType: "Sessional" },
  { courseCode: "ICT 1203", courseName: "Object Oriented Programming", department: "ICT", year: 1, semester: 2, credit: 3, contactHours: 3, courseType: "Theory" },
  { courseCode: "ICT 1204", courseName: "Object Oriented Programming Sessional", department: "ICT", year: 1, semester: 2, credit: 1.5, contactHours: 3, courseType: "Sessional" },
  { courseCode: "ICT 1205", courseName: "Discrete Mathematics", department: "ICT", year: 1, semester: 2, credit: 3, contactHours: 3, courseType: "Theory" },
  { courseCode: "CHEM 1221", courseName: "Chemistry", department: "CHEM", year: 1, semester: 2, credit: 3, contactHours: 3, courseType: "Theory" },
  { courseCode: "CHEM 1222", courseName: "Chemistry Sessional", department: "CHEM", year: 1, semester: 2, credit: 0.75, contactHours: 1.5, courseType: "Sessional" },
  { courseCode: "MATH 1221", courseName: "Ordinary Differential Equations (ODE), Partial Differential Equations (PDE) and Vector Calculus", department: "MATH", year: 1, semester: 2, credit: 3, contactHours: 3, courseType: "Theory" },
  { courseCode: "HSS 1221", courseName: "Bangladesh Studies", department: "HSS", year: 1, semester: 2, credit: 3, contactHours: 3, courseType: "Theory" },

  // =========================
  // 2ND YEAR - 1ST SEMESTER
  // =========================
  { courseCode: "ICT 2101", courseName: "Algorithm Design and Analysis", department: "ICT", year: 2, semester: 1, credit: 3, contactHours: 3, courseType: "Theory" },
  { courseCode: "ICT 2102", courseName: "Algorithm Design and Analysis Sessional", department: "ICT", year: 2, semester: 1, credit: 1.5, contactHours: 3, courseType: "Sessional" },
  { courseCode: "ICT 2103", courseName: "Microprocessor and Assembly Language", department: "ICT", year: 2, semester: 1, credit: 3, contactHours: 3, courseType: "Theory" },
  { courseCode: "ICT 2104", courseName: "Microprocessor and Assembly Language Sessional", department: "ICT", year: 2, semester: 1, credit: 0.75, contactHours: 1.5, courseType: "Sessional" },
  { courseCode: "ICT 2105", courseName: "Data Communication", department: "ICT", year: 2, semester: 1, credit: 3, contactHours: 3, courseType: "Theory" },
  { courseCode: "ICT 2106", courseName: "Data Communication Sessional", department: "ICT", year: 2, semester: 1, credit: 0.75, contactHours: 1.5, courseType: "Sessional" },
  { courseCode: "EEE 2101", courseName: "Electronic Device & Circuit", department: "EEE", year: 2, semester: 1, credit: 3, contactHours: 3, courseType: "Theory" },
  { courseCode: "EEE 2102", courseName: "Electronic Device & Circuit Sessional", department: "EEE", year: 2, semester: 1, credit: 0.75, contactHours: 1.5, courseType: "Sessional" },
  { courseCode: "MATH 2121", courseName: "Matrix and Coordinate Geometry", department: "MATH", year: 2, semester: 1, credit: 3, contactHours: 3, courseType: "Theory" },
  { courseCode: "HSS 2121", courseName: "Sociology", department: "HSS", year: 2, semester: 1, credit: 3, contactHours: 3, courseType: "Theory" },

  // =========================
  // 2ND YEAR - 2ND SEMESTER
  // =========================
  { courseCode: "ICT 2201", courseName: "Database Management System", department: "ICT", year: 2, semester: 2, credit: 3, contactHours: 3, courseType: "Theory" },
  { courseCode: "ICT 2202", courseName: "Database Management System Sessional", department: "ICT", year: 2, semester: 2, credit: 1.5, contactHours: 3, courseType: "Sessional" },
  { courseCode: "ICT 2203", courseName: "Digital Logic Design", department: "ICT", year: 2, semester: 2, credit: 3, contactHours: 3, courseType: "Theory" },
  { courseCode: "ICT 2204", courseName: "Digital Logic Design Sessional", department: "ICT", year: 2, semester: 2, credit: 0.75, contactHours: 1.5, courseType: "Sessional" },
  { courseCode: "ICT 2205", courseName: "Operating System", department: "ICT", year: 2, semester: 2, credit: 3, contactHours: 3, courseType: "Theory" },
  { courseCode: "ICT 2206", courseName: "Operating System Sessional", department: "ICT", year: 2, semester: 2, credit: 0.75, contactHours: 1.5, courseType: "Sessional" },
  { courseCode: "ICT 2208", courseName: "Numerical Analysis Sessional", department: "ICT", year: 2, semester: 2, credit: 1.5, contactHours: 3, courseType: "Sessional" },
  { courseCode: "MATH 2221", courseName: "Linear Algebra, Laplace Transformation and Fourier Analysis", department: "MATH", year: 2, semester: 2, credit: 4, contactHours: 4, courseType: "Theory" },
  { courseCode: "HSS 2221", courseName: "Financial, Cost and Managerial Accounting", department: "HSS", year: 2, semester: 2, credit: 3, contactHours: 3, courseType: "Theory" },

  // =========================
  // 3RD YEAR - 1ST SEMESTER
  // =========================
  { courseCode: "ICT 3101", courseName: "Information System Analysis and Design", department: "ICT", year: 3, semester: 1, credit: 3, contactHours: 3, courseType: "Theory" },
  { courseCode: "ICT 3102", courseName: "Information System Analysis and Design Sessional", department: "ICT", year: 3, semester: 1, credit: 0.75, contactHours: 1.5, courseType: "Sessional" },
  { courseCode: "ICT 3103", courseName: "Digital Signal Processing", department: "ICT", year: 3, semester: 1, credit: 3, contactHours: 3, courseType: "Theory" },
  { courseCode: "ICT 3104", courseName: "Digital Signal Processing Sessional", department: "ICT", year: 3, semester: 1, credit: 0.75, contactHours: 1.5, courseType: "Sessional" },
  { courseCode: "ICT 3105", courseName: "Computer Network", department: "ICT", year: 3, semester: 1, credit: 3, contactHours: 3, courseType: "Theory" },
  { courseCode: "ICT 3106", courseName: "Computer Network Sessional", department: "ICT", year: 3, semester: 1, credit: 0.75, contactHours: 1.5, courseType: "Sessional" },
  { courseCode: "ICT 3108", courseName: "Web Technology Sessional", department: "ICT", year: 3, semester: 1, credit: 1.5, contactHours: 3, courseType: "Sessional" },
  { courseCode: "ICT 3109", courseName: "Computer Architecture", department: "ICT", year: 3, semester: 1, credit: 3, contactHours: 3, courseType: "Theory" },
  { courseCode: "HSS 3121", courseName: "Economics", department: "HSS", year: 3, semester: 1, credit: 3, contactHours: 3, courseType: "Theory" },

  // =========================
  // 3RD YEAR - 2ND SEMESTER
  // =========================
  { courseCode: "ICT 3201", courseName: "Software Engineering", department: "ICT", year: 3, semester: 2, credit: 3, contactHours: 3, courseType: "Theory" },
  { courseCode: "ICT 3202", courseName: "Software Engineering Sessional", department: "ICT", year: 3, semester: 2, credit: 1.5, contactHours: 1.5, courseType: "Sessional" },
  { courseCode: "ICT 3203", courseName: "Computer Graphics and Animation", department: "ICT", year: 3, semester: 2, credit: 3, contactHours: 3, courseType: "Theory" },
  { courseCode: "ICT 3204", courseName: "Computer Graphics and Animation Sessional", department: "ICT", year: 3, semester: 2, credit: 0.75, contactHours: 1.5, courseType: "Sessional" },
  { courseCode: "ICT 3205", courseName: "Theory of Computation", department: "ICT", year: 3, semester: 2, credit: 3, contactHours: 3, courseType: "Theory" },
  { courseCode: "ICT 3206", courseName: "Mobile Application Development Project", department: "ICT", year: 3, semester: 2, credit: 1.5, contactHours: 3, courseType: "Project" },
  { courseCode: "ICT 3207", courseName: "Cyber Security", department: "ICT", year: 3, semester: 2, credit: 3, contactHours: 3, courseType: "Theory" },
  { courseCode: "ICT 3208", courseName: "Cyber Security Sessional", department: "ICT", year: 3, semester: 2, credit: 0.75, contactHours: 1.5, courseType: "Sessional" },
  { courseCode: "HSS 3221", courseName: "Professional Ethics in ICT", department: "HSS", year: 3, semester: 2, credit: 3, contactHours: 3, courseType: "Theory" },

  // =========================
  // 4TH YEAR - 1ST SEMESTER
  // =========================
  { courseCode: "ICT 4101", courseName: "Artificial Intelligence", department: "ICT", year: 4, semester: 1, credit: 3, contactHours: 3, courseType: "Theory" },
  { courseCode: "ICT 4102", courseName: "Artificial Intelligence Sessional", department: "ICT", year: 4, semester: 1, credit: 0.75, contactHours: 1.5, courseType: "Sessional" },
  { courseCode: "ICT 4103", courseName: "Interfacing", department: "ICT", year: 4, semester: 1, credit: 3, contactHours: 3, courseType: "Theory" },
  { courseCode: "ICT 4104", courseName: "Interfacing Sessional", department: "ICT", year: 4, semester: 1, credit: 0.75, contactHours: 1.5, courseType: "Sessional" },
  { courseCode: "ICT 4105", courseName: "Mobile and Wireless Communication", department: "ICT", year: 4, semester: 1, credit: 3, contactHours: 3, courseType: "Theory" },
  { courseCode: "ICT 4106", courseName: "Mobile and Wireless Communication Sessional", department: "ICT", year: 4, semester: 1, credit: 0.75, contactHours: 1.5, courseType: "Sessional" },
  { courseCode: "ICT 4000", courseName: "Project / Thesis", department: "ICT", year: 4, semester: 1, credit: 3, contactHours: 6, courseType: "Project" },
  { courseCode: "ICT 4002", courseName: "Industrial Training", department: "ICT", year: 4, semester: 1, credit: 0.75, contactHours: 1.5, courseType: "Training" },

  // =========================
  // 4TH YEAR - 2ND SEMESTER
  // =========================
  { courseCode: "ICT 4201", courseName: "Distributed System", department: "ICT", year: 4, semester: 2, credit: 3, contactHours: 3, courseType: "Theory" },
  { courseCode: "ICT 4202", courseName: "Distributed System Sessional", department: "ICT", year: 4, semester: 2, credit: 0.75, contactHours: 1.5, courseType: "Sessional" },
  { courseCode: "ICT 4203", courseName: "Machine Learning", department: "ICT", year: 4, semester: 2, credit: 3, contactHours: 3, courseType: "Theory" },
  { courseCode: "ICT 4204", courseName: "Machine Learning Sessional", department: "ICT", year: 4, semester: 2, credit: 0.75, contactHours: 1.5, courseType: "Sessional" },
  { courseCode: "ICT 4000", courseName: "Project / Thesis", department: "ICT", year: 4, semester: 2, credit: 3, contactHours: 6, courseType: "Project" }
];


// ========================================
// FORMAT COURSE CATALOG
// ========================================

const formattedCourseCatalog = cstuCourseCatalog.map((course) => ({
  ...course,

  // Normalize course code
  courseCode: course.courseCode.trim().toUpperCase(),

  // Normalize original department
  department: course.department.trim().toUpperCase(),

  // Convert numeric semester into schema-compatible format
  semester:
    Number(course.semester) === 1
      ? "1st Semester"
      : "2nd Semester",

  // All catalog courses are available to ICT students
  targetDepartments: ["ICT"]
}));

// ========================================
// EXPORT COURSE CATALOG
// ========================================

export default formattedCourseCatalog;
