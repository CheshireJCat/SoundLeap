import React from "react";
import {
  Navigate,
  Route,
  BrowserRouter as Router,
  Routes,
} from "react-router-dom";
import { Toaster } from "@/components/ui/toaster";
import Loading from "./components/common/Loading";
import MainLayout from "./components/layout/MainLayout";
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
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
      <Toaster />
    </Router>
  );
};

export default App;
