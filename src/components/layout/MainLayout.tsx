import type { ReactNode } from "react";
import { useState } from "react";
import { Menu } from "lucide-react";
import { Outlet } from "react-router-dom";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

/*
 * IMPORTANT: This is a React Router v6 LAYOUT ROUTE component.
 *
 * For LLM / future edits:
 * - This component is mounted by <Route element={<MainLayout />}> in src/App.tsx.
 * - Route children MUST be rendered through <Outlet />.
 * - Do NOT remove the <Outlet /> fallback or make this a children-only layout; this project
 *   uses React Router layout routes, and replacing <Outlet /> can lead to a blank screen.
 * - If you add page navigation here, use react-router-dom navigation primitives:
 *   - Prefer <Link /> or <NavLink /> for normal in-app navigation.
 *   - Do NOT use plain <a href="..."> for internal routes, otherwise it will trigger a full page reload.
 *   - If navigation is built with the project's Radix navigation menu wrapper, use
 *     <NavigationMenuLink asChild><Link to="..." /></NavigationMenuLink>.
 *
 * Usage: <Route element={<MainLayout />}>
 *
 * Keep this component as the stable viewport/scroll shell. Product-specific
 * sidebar/header content should be passed through slots rather than recreating
 * parallel AdminLayout/EmployeeLayout shells.
 */
export interface MainLayoutProps {
  sidebar?: ReactNode;
  mobileSidebar?: ReactNode;
  header?: ReactNode;
  mobileHeader?: ReactNode;
  footer?: ReactNode;
  children?: ReactNode;
  className?: string;
  sidebarClassName?: string;
  contentClassName?: string;
  desktopHeaderClassName?: string;
  mobileHeaderClassName?: string;
  mainClassName?: string;
  footerClassName?: string;
  mobileSidebarTitle?: string;
}

const MainLayout = ({
  sidebar,
  mobileSidebar,
  header,
  mobileHeader,
  footer,
  children,
  className,
  sidebarClassName,
  contentClassName,
  desktopHeaderClassName,
  mobileHeaderClassName,
  mainClassName,
  footerClassName,
  mobileSidebarTitle = "导航",
}: MainLayoutProps) => {
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const mobileSidebarContent = mobileSidebar ?? sidebar;

  return (
    <div
      className={cn(
        "flex h-screen w-full overflow-hidden bg-background",
        className,
      )}
      data-role="main-layout"
    >
      {sidebar && (
        <aside className={cn("hidden shrink-0 lg:flex", sidebarClassName)}>
          {sidebar}
        </aside>
      )}

      <div
        className={cn(
          "flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden",
          contentClassName,
        )}
      >
        {mobileSidebarContent && (
          <div
            className={cn(
              "flex h-14 shrink-0 items-center gap-3 border-b bg-card px-4 lg:hidden",
              mobileHeaderClassName,
            )}
          >
            <Sheet open={mobileSidebarOpen} onOpenChange={setMobileSidebarOpen}>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon" aria-label="打开导航">
                  <Menu className="h-5 w-5" />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="w-72 p-0">
                <SheetTitle className="sr-only">
                  {mobileSidebarTitle}
                </SheetTitle>
                <div
                  className="h-full overflow-auto"
                  onClick={(event) => {
                    if (
                      event.target instanceof HTMLElement &&
                      event.target.closest("a")
                    ) {
                      setMobileSidebarOpen(false);
                    }
                  }}
                >
                  {mobileSidebarContent}
                </div>
              </SheetContent>
            </Sheet>
            {mobileHeader && (
              <div className="min-w-0 flex-1">{mobileHeader}</div>
            )}
          </div>
        )}

        {header && (
          <div
            className={cn(
              "shrink-0",
              mobileSidebarContent && "hidden lg:block",
              desktopHeaderClassName,
            )}
          >
            {header}
          </div>
        )}

        <main className={cn("min-h-0 flex-1 overflow-auto", mainClassName)}>
          {/* Required for nested route content. Keep Outlet; do not replace with children. */}
          {children ?? <Outlet />}
        </main>

        {footer && (
          <footer className={cn("shrink-0", footerClassName)}>{footer}</footer>
        )}
      </div>
    </div>
  );
};

export default MainLayout;
