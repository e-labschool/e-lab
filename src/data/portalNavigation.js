import { BookOpen, PenLine, Library, TrendingUp, FlaskConical, Users, Presentation, CalendarDays, FileEdit } from "lucide-react";

// A single navigation / welcome-card definition for each role. Keep routes,
// sequence, labels and semantic colours in sync across the entire portal.
export const STUDENT_TABS = [
  { to: "/student/learn", label: "Learn", icon: BookOpen, tone: "indigo", art: "learn", text: "Explore your syllabus.", action: "Continue learning" },
  { to: "/student/simulations", label: "Simulations", icon: FlaskConical, tone: "teal", art: "simulations", text: "Experiment with science.", action: "Explore simulations" },
  { to: "/student/solve", label: "Assess", icon: PenLine, tone: "amber", art: "assess", text: "Practise exam-style questions.", action: "Start practice" },
  { to: "/student/resources", label: "Resources", icon: Library, tone: "green", art: "resources", text: "Notes, worksheets and practicals.", action: "View resources" },
  { to: "/student/progress", label: "Progress", icon: TrendingUp, tone: "indigo", art: "progress", text: "See your learning journey.", action: "View progress" },
  { to: "/student/classes", label: "Classes", icon: Users, tone: "violet", art: "classes", text: "View assigned work.", action: "My classes" },
];

export const TEACHER_TABS = [
  { to: "/teacher/teach", label: "Teach", icon: Presentation, tone: "teal", art: "teach", text: "Open a ready-to-teach session instantly.", action: "Open Lesson Library" },
  { to: "/teacher/class-planner", label: "Class Planner", icon: CalendarDays, tone: "teal", art: "planner", text: "Choose a class, date and lesson session.", action: "Schedule a lesson" },
  { to: "/teacher/classes", label: "Classes", icon: Users, tone: "violet", art: "classes", text: "Manage your classes.", action: "View classes" },
  { to: "/teacher/simulations", label: "Simulations", icon: FlaskConical, tone: "indigo", art: "simulations", text: "Bring science to life.", action: "Explore simulations" },
  { to: "/teacher/question-builder", label: "Question Builder", icon: FileEdit, tone: "amber", art: "assess", text: "Create assessments.", action: "Build a paper" },
  { to: "/teacher/resources", label: "Resources", icon: Library, tone: "green", art: "resources", text: "Teaching materials and worksheets.", action: "Browse resources" },
];
export const portalTabs = role => role === "teacher" ? TEACHER_TABS : STUDENT_TABS;
