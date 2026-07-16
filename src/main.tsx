import { createElement } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.tsx";
import { AppWrapper } from "./components/common/PageMeta.tsx";
import { I18nProvider } from "./i18n/I18nProvider.tsx";

const rootElement = document.querySelector("#root");
if (!rootElement) {
  throw new Error("Root element not found");
}

function renderApp() {
  return createElement(
    AppWrapper,
    null,
    createElement(I18nProvider, null, createElement(App)),
  );
}

createRoot(rootElement).render(renderApp());
