import { lazy, type ComponentType } from "react";
import { siteContent } from "@/content/siteContent";
import ContentPage from "@/pages/ContentPage";
import LandingPage from "@/pages/LandingPage";

const VoiceGamePage = lazy(() => import("@/pages/VoiceGamePage"));

/**
 * Route authoring contract:
 * - This file must default-export the app routes array.
 * - The routes array must contain a concrete home page route with `path: "/"`.
 * - Do not remove the "/" route unless you also intentionally update the template checks.
 *
 * Why:
 * - App.tsx renders a real not-found page for unknown URLs.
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
    Component: LandingPage,
  },
  {
    name: "SoundLeap",
    path: "/en",
    Component: LandingPage,
  },
  {
    name: "声跃奇境游戏",
    path: "/play",
    Component: VoiceGamePage,
  },
  {
    name: "Play SoundLeap",
    path: "/en/play",
    Component: VoiceGamePage,
  },
  ...siteContent.pages.flatMap((page) => [
    {
      name: page["zh-CN"].title,
      path: page.path.replace(/\/$/, ""),
      Component: ContentPage as ComponentType<Record<string, unknown>>,
      componentProps: { pageId: page.id },
    },
    {
      name: page.en.title,
      path: `/en${page.path}`.replace(/\/$/, ""),
      Component: ContentPage as ComponentType<Record<string, unknown>>,
      componentProps: { pageId: page.id },
    },
  ]),
];

export default routes;
