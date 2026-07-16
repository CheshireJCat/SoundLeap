import type { ComponentType } from "react";
import VoiceGamePage from "@/pages/VoiceGamePage";

/**
 * Route authoring contract:
 * - This file must default-export the app routes array.
 * - The routes array must contain a concrete home page route with `path: "/"`.
 * - Do not remove the "/" route unless you also intentionally update the template checks.
 *
 * Why:
 * - App.tsx redirects unknown URLs to "/".
 * - If "/" is missing, generation/build checks should fail fast so the route config gets fixed.
 */
interface RouteConfig {
  name: string;
  path: string;
  /**
   * Store Component reference, NOT JSX like <HomePage />.
   *
   * @example
   * // Good
   * { Component: HomePage }
   * { Component: BookFormPage, componentProps: { mode: "create" } }
   *
   * // Bad - JSX at module level
   * { element: <HomePage /> }
   *
   * // Bad - calling component as function (breaks with lazy/hooks)
   * { Component: () => BookFormPage({ mode: "create" }) }
   */
  Component: ComponentType<Record<string, unknown>>;
  componentProps?: Record<string, unknown>;
  visible?: boolean;
}

const routes: RouteConfig[] = [
  {
    name: "声跃奇境",
    path: "/",
    Component: VoiceGamePage,
  },
  {
    name: "SoundLeap",
    path: "/en",
    Component: VoiceGamePage,
  },
];

export default routes;
