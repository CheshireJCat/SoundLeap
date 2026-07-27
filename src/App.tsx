import React from "react";
import { Route, BrowserRouter as Router, Routes } from "react-router-dom";
import { Toaster } from "@/components/ui/toaster";
import Loading from "./components/common/Loading";
import MainLayout from "./components/layout/MainLayout";
import NotFoundPage from "./pages/NotFoundPage";
import routes from "./routes";

const App: React.FC = () => {
  return (
    <Router
      future={{
        v7_relativeSplatPath: true,
        v7_startTransition: true,
      }}
    >
      <Routes>
        <Route element={<MainLayout />}>
          {routes.map(({ path, Component, componentProps }) => (
            <Route
              key={path}
              path={path}
              element={
                <React.Suspense
                  fallback={<Loading containerClassName="min-h-screen" />}
                >
                  <Component {...componentProps} />
                </React.Suspense>
              }
            />
          ))}
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
      <Toaster />
    </Router>
  );
};

export default App;
