import { createElement } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.tsx";
import { AppWrapper } from "./components/common/PageMeta.tsx";

const rootElement = document.querySelector("#root");
if (!rootElement) {
  throw new Error("Root element not found");
}

function renderApp() {
  return createElement(AppWrapper, null, createElement(App));
}

createRoot(rootElement).render(renderApp());
