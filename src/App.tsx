import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { RequireAdmin, RequireAuth } from './components/RouteGuards';
import { HomePage } from './pages/HomePage';
import { CategoriesPage } from './pages/CategoriesPage';
import { FeaturesPage } from './pages/FeaturesPage';
import { AboutPage } from './pages/AboutPage';
import { ForgotPasswordPage, LoginPage, RegisterPage } from './pages/AuthPages';
import { DashboardPage } from './pages/DashboardPage';
import {
  ExamInstructionsPage,
  ExamsCatalogPage,
  SelectCategoryPage,
  SelectGradePage,
} from './pages/ExamSelectionPages';
import { ExamEnginePage } from './pages/ExamEnginePage';
import { ResultPage } from './pages/ResultPage';
import {
  BookmarksPage,
  HistoryPage,
  PracticeBankPage,
  ProfilePage,
} from './pages/StudentLibraryPages';
import {
  AdminOverviewPage,
  AdminResultsPage,
  AdminSettingsPage,
  AdminStudentsPage,
} from './pages/admin/AdminOverviewAndStudents';
import { AdminQuestionBankPage } from './pages/admin/AdminQuestionBankPage';
import { AdminExamsPage } from './pages/admin/AdminExamsPage';
import { AdminImportPage } from './pages/admin/AdminImportPage';
import { AdminSyllabusPage } from './pages/admin/AdminSyllabusPage';
import { StudentExamConfigPage } from './pages/StudentExamConfigPage';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Public Website */}
          <Route path="/" element={<HomePage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/features" element={<FeaturesPage />} />
          <Route path="/categories" element={<CategoriesPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />

          {/* Publicly browsable catalog & category flow */}
          <Route path="/exams" element={<ExamsCatalogPage />} />
          <Route path="/exams/select-category" element={<SelectCategoryPage />} />

          {/* Authenticated Student Routes */}
          <Route
            path="/dashboard"
            element={
              <RequireAuth>
                <DashboardPage />
              </RequireAuth>
            }
          />
          <Route
            path="/exams/select-grade"
            element={
              <RequireAuth>
                <SelectGradePage />
              </RequireAuth>
            }
          />
          <Route
            path="/exams/instructions"
            element={
              <RequireAuth>
                <ExamInstructionsPage />
              </RequireAuth>
            }
          />
          <Route
            path="/exams/configure"
            element={
              <RequireAuth>
                <StudentExamConfigPage />
              </RequireAuth>
            }
          />
          <Route
            path="/exam/:attemptId"
            element={
              <RequireAuth>
                <ExamEnginePage />
              </RequireAuth>
            }
          />
          <Route
            path="/results/:attemptId"
            element={
              <RequireAuth>
                <ResultPage />
              </RequireAuth>
            }
          />
          <Route
            path="/history"
            element={
              <RequireAuth>
                <HistoryPage />
              </RequireAuth>
            }
          />
          <Route
            path="/practice"
            element={
              <RequireAuth>
                <PracticeBankPage />
              </RequireAuth>
            }
          />
          <Route
            path="/bookmarks"
            element={
              <RequireAuth>
                <BookmarksPage />
              </RequireAuth>
            }
          />
          <Route
            path="/profile"
            element={
              <RequireAuth>
                <ProfilePage />
              </RequireAuth>
            }
          />

          {/* Protected Administrator Routes */}
          <Route
            path="/admin"
            element={
              <RequireAdmin>
                <AdminOverviewPage />
              </RequireAdmin>
            }
          />
          <Route
            path="/admin/students"
            element={
              <RequireAdmin>
                <AdminStudentsPage />
              </RequireAdmin>
            }
          />
          <Route
            path="/admin/exams"
            element={
              <RequireAdmin>
                <AdminExamsPage />
              </RequireAdmin>
            }
          />
          <Route
            path="/admin/questions"
            element={
              <RequireAdmin>
                <AdminQuestionBankPage />
              </RequireAdmin>
            }
          />
          <Route
            path="/admin/question-bank"
            element={
              <RequireAdmin>
                <AdminQuestionBankPage />
              </RequireAdmin>
            }
          />
          <Route
            path="/admin/import"
            element={
              <RequireAdmin>
                <AdminImportPage />
              </RequireAdmin>
            }
          />
          <Route
            path="/admin/results"
            element={
              <RequireAdmin>
                <AdminResultsPage />
              </RequireAdmin>
            }
          />
          <Route
            path="/admin/syllabus"
            element={
              <RequireAdmin>
                <AdminSyllabusPage />
              </RequireAdmin>
            }
          />
          <Route
            path="/admin/settings"
            element={
              <RequireAdmin>
                <AdminSettingsPage />
              </RequireAdmin>
            }
          />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
